/**
 * Interactive Workspace Cutouts Engine & Persistence (`#/dieline/:id`)
 * Supports 4 precision shapes ('circle' | 'stadium' | 'rect' | 'rounded_rect')
 * with optional N×M ventilation/grid array, panel-anchored positioning,
 * smart center snapping, <5 mm fold-clearance warnings, and localStorage persistence.
 */

import { clamp, arcCubics, buildPathCmds, stadiumSlotCmds } from './primitives.js';
import { evaluateBlueprint } from './studio/blueprint.js';

export const WORKSPACE_CUTOUTS_STORAGE_KEY = 'mahafold_workspace_cutouts_v1';
export const SAFE_MARGIN_MM = 5;
export const SNAP_THRESHOLD_MM = 3;

export const CUTOUT_SHAPES = ['circle', 'stadium', 'rect', 'rounded_rect'];

let memoryCutoutStore = {};

function round3(n) {
  return Number((Number(n) || 0).toFixed(3));
}

function readAllStoredCutouts() {
  if (typeof localStorage === 'undefined') {
    return memoryCutoutStore;
  }
  try {
    const raw = localStorage.getItem(WORKSPACE_CUTOUTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStoredCutouts(map) {
  if (typeof localStorage === 'undefined') {
    memoryCutoutStore = map && typeof map === 'object' ? map : {};
    return true;
  }
  try {
    const keys = Object.keys(map || {}).filter(k => Array.isArray(map[k]) && map[k].length > 0);
    if (keys.length === 0) {
      localStorage.removeItem(WORKSPACE_CUTOUTS_STORAGE_KEY);
    } else {
      const compact = {};
      for (const k of keys) compact[k] = map[k];
      localStorage.setItem(WORKSPACE_CUTOUTS_STORAGE_KEY, JSON.stringify(compact));
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Reset in-memory test store (used in Node unit tests where localStorage is absent).
 */
export function __resetMemoryCutoutsForTest() {
  memoryCutoutStore = {};
}

export function normalizeCutout(raw = {}, idx = 0) {
  const shape = CUTOUT_SHAPES.includes(raw.shape) ? raw.shape : 'rounded_rect';
  const id = typeof raw.id === 'string' && raw.id.trim()
    ? raw.id.trim()
    : `cut_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
  const rotation = Number(raw.rotation) === 90 ? 90 : 0;
  const cols = clamp(Math.round(Number(raw.cols) || 1), 1, 20);
  const rows = clamp(Math.round(Number(raw.rows) || 1), 1, 20);
  const gapX = Math.max(1, round3(Number.isFinite(Number(raw.gapX)) ? Number(raw.gapX) : 8));
  const gapY = Math.max(1, round3(Number.isFinite(Number(raw.gapY)) ? Number(raw.gapY) : 8));
  const diameter = clamp(round3(Number(raw.diameter) || 15), 2, 1000);
  const w = clamp(round3(Number(raw.w) || (shape === 'stadium' ? 40 : 60)), 2, 2000);
  const h = clamp(round3(Number(raw.h) || (shape === 'stadium' ? 14 : 40)), 2, 2000);
  const rMax = Math.max(0, Math.min(w, h) / 2 - 0.1);
  const rawR = Number.isFinite(Number(raw.r)) ? Number(raw.r) : 6;
  const r = clamp(round3(Math.max(0, rawR)), 0, rMax);

  return {
    id,
    name: typeof raw.name === 'string' ? raw.name.trim() : '',
    shape,
    panelId: typeof raw.panelId === 'string' && raw.panelId.trim() ? raw.panelId.trim() : 'free',
    offsetX: round3(Number.isFinite(Number(raw.offsetX)) ? Number(raw.offsetX) : 0),
    offsetY: round3(Number.isFinite(Number(raw.offsetY)) ? Number(raw.offsetY) : 0),
    diameter,
    w,
    h,
    r,
    rotation,
    cols,
    rows,
    gapX,
    gapY
  };
}

export function getBoxCutouts(boxId) {
  if (!boxId) return [];
  const all = readAllStoredCutouts();
  const list = all[boxId];
  return Array.isArray(list) ? list.map((c, idx) => normalizeCutout(c, idx)) : [];
}

export function setBoxCutouts(boxId, list) {
  if (!boxId) return [];
  const normalized = (Array.isArray(list) ? list : []).map((c, idx) => normalizeCutout(c, idx));
  const all = readAllStoredCutouts();
  if (normalized.length === 0) {
    delete all[boxId];
  } else {
    all[boxId] = normalized;
  }
  writeAllStoredCutouts(all);
  return normalized;
}

export function pickDefaultPanel(panels = []) {
  if (!Array.isArray(panels) || panels.length === 0) return null;
  const prefOrder = ['lid', 'front', 'base', 'top_lid', 'col2', 'col4', 'top'];
  for (const pid of prefOrder) {
    const found = panels.find(p => p.id === pid && !p.isFree);
    if (found) return found;
  }
  return panels.find(p => !p.isFree) || panels[0];
}

export function addBoxCutout(boxId, shapeOrPatch = 'rounded_rect', panels = []) {
  const existing = getBoxCutouts(boxId);
  const patch = typeof shapeOrPatch === 'string'
    ? { shape: shapeOrPatch }
    : (shapeOrPatch && typeof shapeOrPatch === 'object' ? shapeOrPatch : {});
  const shape = CUTOUT_SHAPES.includes(patch.shape) ? patch.shape : 'rounded_rect';

  let targetPanel = panels.find(p => p.id === patch.panelId) || pickDefaultPanel(panels);
  const pw = targetPanel?.w || 100;
  const ph = targetPanel?.h || 80;

  let defaults = {};
  if (shape === 'circle') {
    const d = Math.max(4, Math.min(15, Math.floor(Math.min(pw, ph) * 0.45)));
    defaults = { diameter: d, w: d, h: d, r: 0 };
  } else if (shape === 'stadium') {
    const sw = Math.max(10, Math.min(44, Math.round(pw * 0.48)));
    const sh = Math.max(5, Math.min(14, Math.round(ph * 0.35), sw - 2));
    defaults = { w: sw, h: sh, r: Math.floor(sh / 2) };
  } else if (shape === 'rect') {
    const rw = Math.max(10, Math.min(60, Math.round(pw * 0.55)));
    const rh = Math.max(10, Math.min(40, Math.round(ph * 0.48)));
    defaults = { w: rw, h: rh, r: 0 };
  } else {
    const rw = Math.max(12, Math.min(60, Math.round(pw * 0.55)));
    const rh = Math.max(12, Math.min(40, Math.round(ph * 0.48)));
    const rr = Math.min(6, Math.max(1, Math.floor(Math.min(rw, rh) * 0.2)));
    defaults = { w: rw, h: rh, r: rr };
  }

  const created = normalizeCutout({
    ...defaults,
    ...patch,
    shape,
    panelId: patch.panelId || targetPanel?.id || 'free',
    offsetX: patch.offsetX ?? 0,
    offsetY: patch.offsetY ?? 0
  }, existing.length);

  setBoxCutouts(boxId, [...existing, created]);
  return created;
}

export function updateBoxCutout(boxId, cutoutId, patch = {}) {
  const existing = getBoxCutouts(boxId);
  let updated = null;
  const next = existing.map((item, idx) => {
    if (item.id !== cutoutId) return item;
    updated = normalizeCutout({ ...item, ...patch, id: item.id }, idx);
    return updated;
  });
  if (!updated) return null;
  setBoxCutouts(boxId, next);
  return updated;
}

export function duplicateBoxCutout(boxId, cutoutId) {
  const existing = getBoxCutouts(boxId);
  const idx = existing.findIndex(item => item.id === cutoutId);
  if (idx < 0) return null;
  const src = existing[idx];
  const copy = normalizeCutout({
    ...src,
    id: `cut_${Date.now().toString(36)}_dup_${Math.random().toString(36).slice(2, 6)}`,
    name: src.name ? `${src.name} (Copy)` : '',
    offsetY: round3(src.offsetY + 12)
  }, existing.length);
  const next = [...existing.slice(0, idx + 1), copy, ...existing.slice(idx + 1)];
  setBoxCutouts(boxId, next);
  return copy;
}

export function deleteBoxCutout(boxId, cutoutId) {
  const existing = getBoxCutouts(boxId);
  const next = existing.filter(item => item.id !== cutoutId);
  if (next.length === existing.length) return false;
  setBoxCutouts(boxId, next);
  return true;
}

export function clearBoxCutouts(boxId) {
  setBoxCutouts(boxId, []);
}

function makePanelEntry(id, name, xL, xR, yT, yB, isFree = false) {
  const minX = round3(Math.min(xL, xR));
  const maxX = round3(Math.max(xL, xR));
  const minY = round3(Math.min(yT, yB));
  const maxY = round3(Math.max(yT, yB));
  return {
    id,
    name: String(name || id).toUpperCase(),
    xL: minX,
    xR: maxX,
    yT: minY,
    yB: maxY,
    cx: round3((minX + maxX) / 2),
    cy: round3((minY + maxY) / 2),
    w: round3(Math.max(1, maxX - minX)),
    h: round3(Math.max(1, maxY - minY)),
    isFree
  };
}

/**
 * Resolve selectable/snap-able panel rectangles (in centered mm geometry coords)
 * for any active descriptor (`strip`, `tray`, or `blueprint`).
 */
export function resolvePanelTargets(desc, values = {}, geom = null) {
  const safeW = Number(geom?.w) || 200;
  const safeH = Number(geom?.h) || 200;
  const L = Math.max(10, Number(values.L) || 120);
  const W = Math.max(10, Number(values.W) || 80);
  const H = Math.max(10, Number(values.H) || 60);

  const panels = [];
  const seenIds = new Set();
  const pushUnique = (entry) => {
    if (!entry || !entry.id || seenIds.has(entry.id) || entry.w < 4 || entry.h < 4) return;
    seenIds.add(entry.id);
    panels.push(entry);
  };

  if (desc?.blueprint) {
    try {
      const bpRes = evaluateBlueprint(desc.blueprint, values, { includeHitMap: true });
      const rawPanels = Array.isArray(bpRes?.hitMap?.panels) ? bpRes.hitMap.panels : [];

      // Disambiguate repeated panel names like SIDE -> SIDE 1, SIDE 2
      const nameCounts = {};
      rawPanels.forEach(p => {
        const key = String(p.name || p.id).toUpperCase();
        nameCounts[key] = (nameCounts[key] || 0) + 1;
      });
      const nameSeq = {};
      const disambiguated = rawPanels.map(p => {
        const rawKey = String(p.name || p.id).toUpperCase();
        let display = rawKey;
        if (nameCounts[rawKey] > 1) {
          nameSeq[rawKey] = (nameSeq[rawKey] || 0) + 1;
          display = `${rawKey} ${nameSeq[rawKey]}`;
        }
        return makePanelEntry(p.id, display, p.xL, p.xR, p.yT, p.yB, false);
      });

      const baseEntry = disambiguated.find(p => p.id === 'base');
      const boxId = desc.id;

      // Special enrichment for key tray / hinged boxes so TOP LID / BASE are first-class targets
      if (boxId === 'mailerbox' && baseEntry) {
        const sH = Number(bpRes.scope?.sH ?? H);
        const sW = Number(bpRes.scope?.sW ?? W);
        const lidWExtra = Number(bpRes.scope?.lidWExtra ?? 0.42);
        const lidXL = baseEntry.xL + 1.0;
        const lidXR = baseEntry.xR - 1.0;
        const backYT = baseEntry.yT - sH;
        const lidYT = backYT - (sW + lidWExtra);
        pushUnique(makePanelEntry('lid', 'TOP LID', lidXL, lidXR, lidYT, backYT));
        pushUnique(baseEntry);
        pushUnique(makePanelEntry('back_wall', 'BACK WALL', baseEntry.xL + 0.4, baseEntry.xR - 0.4, backYT, baseEntry.yT));
        pushUnique(makePanelEntry('front_wall', 'FRONT WALL', baseEntry.xL + 0.5, baseEntry.xR - 0.5, baseEntry.yB, baseEntry.yB + sH - 0.5));
      } else if ((boxId === 'boxtype1' || boxId === 'hingedlidglue6') && baseEntry) {
        // In hingedlidglue6.js, blueprint base rect is HINGE; TOP LID sits above, BASE sits below
        pushUnique(makePanelEntry('top_lid', 'TOP LID', baseEntry.xL, baseEntry.xR, baseEntry.yT - W, baseEntry.yT));
        pushUnique(makePanelEntry('base', 'BASE', baseEntry.xL, baseEntry.xR, baseEntry.yB, baseEntry.yB + W));
        pushUnique(makePanelEntry('hinge', 'HINGE', baseEntry.xL, baseEntry.xR, baseEntry.yT, baseEntry.yB));
        pushUnique(makePanelEntry('lid_front', 'LID FRONT', baseEntry.xL, baseEntry.xR, baseEntry.yT - W - H, baseEntry.yT - W));
        pushUnique(makePanelEntry('front_wall', 'FRONT WALL', baseEntry.xL, baseEntry.xR, baseEntry.yB + W, baseEntry.yB + W + H));
      } else if (boxId === 'trayhollowwall' && baseEntry) {
        const T = Number(bpRes.scope?.T ?? (Number(values.rim) || 7));
        const hEndOut = Number(bpRes.scope?.hEndOut ?? H);
        const hSideOut = Number(bpRes.scope?.hSideOut ?? Math.max(12, H - 1));
        // Visible floor cavity is inset by hollow rim T
        pushUnique(makePanelEntry('base', 'BASE (INNER)', baseEntry.xL + T, baseEntry.xR - T, baseEntry.yT + T, baseEntry.yB - T));
        pushUnique(makePanelEntry('top_wall', 'TOP WALL', baseEntry.xL, baseEntry.xR, baseEntry.yT - hEndOut, baseEntry.yT));
        pushUnique(makePanelEntry('bottom_wall', 'BOTTOM WALL', baseEntry.xL, baseEntry.xR, baseEntry.yB, baseEntry.yB + hEndOut));
        pushUnique(makePanelEntry('left_wall', 'LEFT WALL', baseEntry.xL - hSideOut, baseEntry.xL, baseEntry.yT, baseEntry.yB));
        pushUnique(makePanelEntry('right_wall', 'RIGHT WALL', baseEntry.xR, baseEntry.xR + hSideOut, baseEntry.yT, baseEntry.yB));
      } else if (boxId === 'traydoublewall' && baseEntry) {
        const H_in = Number(bpRes.scope?.H_in ?? Math.max(10, H - 0.5));
        pushUnique(baseEntry);
        pushUnique(makePanelEntry('top_wall', 'TOP WALL', baseEntry.xL, baseEntry.xR, baseEntry.yT - H_in, baseEntry.yT));
        pushUnique(makePanelEntry('bottom_wall', 'BOTTOM WALL', baseEntry.xL, baseEntry.xR, baseEntry.yB, baseEntry.yB + H_in));
        pushUnique(makePanelEntry('left_wall', 'LEFT WALL', baseEntry.xL - H_in, baseEntry.xL, baseEntry.yT, baseEntry.yB));
        pushUnique(makePanelEntry('right_wall', 'RIGHT WALL', baseEntry.xR, baseEntry.xR + H_in, baseEntry.yT, baseEntry.yB));
      } else {
        for (const p of disambiguated) pushUnique(p);
        // Add TOP LID / BOT LID flaps for standard tuck cartons
        if (['rtebox', 'stebox', 'ttslbbox', 'ttalbbox'].includes(boxId)) {
          const frontP = disambiguated.find(p => p.id === 'front');
          const backP = disambiguated.find(p => p.id === 'back');
          const sW = Number(bpRes.scope?.sW ?? W);
          if (frontP) {
            pushUnique(makePanelEntry('top_lid', 'TOP LID', frontP.xL + 0.42, frontP.xR - 0.42, frontP.yT - sW, frontP.yT));
          }
          if (backP && boxId === 'rtebox') {
            pushUnique(makePanelEntry('bot_lid', 'BOT LID', backP.xL + 0.42, backP.xR - 0.42, backP.yB, backP.yB + sW));
          } else if (frontP && boxId === 'stebox') {
            pushUnique(makePanelEntry('bot_lid', 'BOT LID', frontP.xL + 0.42, frontP.xR - 0.42, frontP.yB, frontP.yB + sW));
          }
        }
      }
    } catch {
      // Fall back gracefully to free-sheet mode
    }
  }

  pushUnique(makePanelEntry('free', 'FREE / SHEET', -safeW / 2, safeW / 2, -safeH / 2, safeH / 2, true));
  return panels;
}

export function findPanelAtPoint(panels = [], x, y) {
  for (const p of panels) {
    if (p.isFree) continue;
    if (x >= p.xL && x <= p.xR && y >= p.yT && y <= p.yB) {
      return p;
    }
  }
  return panels.find(p => p.isFree) || panels[0] || null;
}

export function computeSnapOffset(panel, rawOffsetX, rawOffsetY, threshold = SNAP_THRESHOLD_MM, disableSnap = false) {
  if (!panel || disableSnap) {
    return { offsetX: round3(rawOffsetX), offsetY: round3(rawOffsetY), snapX: false, snapY: false };
  }
  const snapX = Math.abs(rawOffsetX) <= threshold;
  const snapY = Math.abs(rawOffsetY) <= threshold;
  return {
    offsetX: snapX ? 0 : round3(rawOffsetX),
    offsetY: snapY ? 0 : round3(rawOffsetY),
    snapX,
    snapY
  };
}

function sampleCirclePolygon(cx, cy, r, segs = 24) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([round3(cx + r * Math.cos(a)), round3(cy + r * Math.sin(a))]);
  }
  return pts;
}

function sampleRoundedRectPolygon(cx, cy, w, h, r, segsCorner = 5) {
  const rr = clamp(r, 0, Math.min(w, h) / 2 - 0.05);
  if (rr <= 0.05) {
    return [
      [round3(cx - w / 2), round3(cy - h / 2)],
      [round3(cx + w / 2), round3(cy - h / 2)],
      [round3(cx + w / 2), round3(cy + h / 2)],
      [round3(cx - w / 2), round3(cy + h / 2)]
    ];
  }
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  const corners = [
    [x1 - rr, y0 + rr, -Math.PI / 2, 0],
    [x1 - rr, y1 - rr, 0, Math.PI / 2],
    [x0 + rr, y1 - rr, Math.PI / 2, Math.PI],
    [x0 + rr, y0 + rr, Math.PI, (3 * Math.PI) / 2]
  ];
  const pts = [];
  for (const [ccx, ccy, a0, a1] of corners) {
    for (let i = 0; i <= segsCorner; i++) {
      const a = a0 + ((a1 - a0) * i) / segsCorner;
      pts.push([round3(ccx + rr * Math.cos(a)), round3(ccy + rr * Math.sin(a))]);
    }
  }
  return pts;
}

function roundedRectCmds(cx, cy, w, h, r) {
  const rr = clamp(r, 0, Math.min(w, h) / 2 - 0.05);
  if (rr <= 0.05) {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const y0 = cy - h / 2;
    const y1 = cy + h / 2;
    return buildPathCmds([x0, y0], [['L', [x1, y0]], ['L', [x1, y1]], ['L', [x0, y1]]], { close: true });
  }
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  const els = [
    ['L', [x1 - rr, y0]],
    ...arcCubics(x1 - rr, y0 + rr, rr, -90, 0, 1),
    ['L', [x1, y1 - rr]],
    ...arcCubics(x1 - rr, y1 - rr, rr, 0, 90, 1),
    ['L', [x0 + rr, y1]],
    ...arcCubics(x0 + rr, y1 - rr, rr, 90, 180, 1),
    ['L', [x0, y0 + rr]],
    ...arcCubics(x0 + rr, y0 + rr, rr, 180, 270, 1)
  ];
  return buildPathCmds([x0 + rr, y0], els, { close: true });
}

function singleShapeCmds(shape, cx, cy, effW, effH, radius) {
  if (shape === 'circle') {
    const r = Math.max(1, effW / 2);
    return buildPathCmds(
      [cx + r, cy],
      [...arcCubics(cx, cy, r, 0, 180, 2), ...arcCubics(cx, cy, r, 180, 360, 2)],
      { close: true }
    );
  }
  if (shape === 'stadium') {
    return stadiumSlotCmds(cx, cy, effW, effH, { segs: 2 });
  }
  if (shape === 'rounded_rect') {
    return roundedRectCmds(cx, cy, effW, effH, radius);
  }
  // 'rect'
  const x0 = cx - effW / 2;
  const x1 = cx + effW / 2;
  const y0 = cy - effH / 2;
  const y1 = cy + effH / 2;
  return buildPathCmds([x0, y0], [['L', [x1, y0]], ['L', [x1, y1]], ['L', [x0, y1]]], { close: true });
}

function singleShapePolygonLocal(shape, lx, ly, effW, effH, radius) {
  if (shape === 'circle') {
    return sampleCirclePolygon(lx, ly, Math.max(1, effW / 2), 24);
  }
  if (shape === 'stadium') {
    return sampleRoundedRectPolygon(lx, ly, effW, effH, Math.min(effW, effH) / 2, 6);
  }
  if (shape === 'rounded_rect') {
    return sampleRoundedRectPolygon(lx, ly, effW, effH, radius, 5);
  }
  return sampleRoundedRectPolygon(lx, ly, effW, effH, 0, 1);
}

/**
 * Evaluate a single normalized cutout against its resolved panel rectangle.
 */
export function evaluateCutout(rawCutout, panel) {
  const cutout = normalizeCutout(rawCutout);
  const safePanel = panel || makePanelEntry('free', 'FREE / SHEET', -200, 200, -200, 200, true);

  let baseW = cutout.shape === 'circle' ? cutout.diameter : cutout.w;
  let baseH = cutout.shape === 'circle' ? cutout.diameter : cutout.h;
  const effW = cutout.rotation === 90 && cutout.shape !== 'circle' ? baseH : baseW;
  const effH = cutout.rotation === 90 && cutout.shape !== 'circle' ? baseW : baseH;

  const cols = cutout.cols;
  const rows = cutout.rows;
  const stepX = effW + cutout.gapX;
  const stepY = effH + cutout.gapY;
  const groupW = cols * effW + (cols - 1) * cutout.gapX;
  const groupH = rows * effH + (rows - 1) * cutout.gapY;

  const gx = round3(safePanel.cx + cutout.offsetX);
  const gy = round3(safePanel.cy + cutout.offsetY);
  const startCellX = gx - groupW / 2 + effW / 2;
  const startCellY = gy - groupH / 2 + effH / 2;
  const localStartX = cutout.offsetX - groupW / 2 + effW / 2;
  const localStartY = cutout.offsetY - groupH / 2 + effH / 2;

  const paths = [];
  const polygonsLocal = [];

  for (let ir = 0; ir < rows; ir++) {
    for (let ic = 0; ic < cols; ic++) {
      const cx = round3(startCellX + ic * stepX);
      const cy = round3(startCellY + ir * stepY);
      const lx = round3(localStartX + ic * stepX);
      const ly = round3(localStartY + ir * stepY);
      paths.push(singleShapeCmds(cutout.shape, cx, cy, effW, effH, cutout.r));
      polygonsLocal.push(singleShapePolygonLocal(cutout.shape, lx, ly, effW, effH, cutout.r));
    }
  }

  const minX = round3(gx - groupW / 2);
  const maxX = round3(gx + groupW / 2);
  const minY = round3(gy - groupH / 2);
  const maxY = round3(gy + groupH / 2);

  let minClearance = SAFE_MARGIN_MM;
  let status = 'ok';
  if (!safePanel.isFree) {
    minClearance = round3(
      Math.min(minX - safePanel.xL, safePanel.xR - maxX, minY - safePanel.yT, safePanel.yB - maxY)
    );
    if (minClearance < 0) status = 'overflow';
    else if (minClearance < SAFE_MARGIN_MM) status = 'warn';
  }

  return {
    cutout,
    panel: safePanel,
    effW,
    effH,
    paths,
    polygonsLocal,
    bbox: {
      minX,
      maxX,
      minY,
      maxY,
      cx: gx,
      cy: gy,
      w: round3(groupW),
      h: round3(groupH)
    },
    minClearance,
    status
  };
}

/**
 * Evaluate all workspace cutouts for the active descriptor, dimension values, and 2D geometry.
 */
export function evaluateWorkspaceCutouts(desc, values, geom, cutoutList = null) {
  const panels = resolvePanelTargets(desc, values, geom);
  const list = Array.isArray(cutoutList) ? cutoutList : getBoxCutouts(desc?.id);
  const freePanel = panels.find(p => p.isFree) || panels[0];

  const items = list.map((raw, idx) => {
    const cutout = normalizeCutout(raw, idx);
    const panel = panels.find(p => p.id === cutout.panelId) || freePanel;
    return evaluateCutout(cutout, panel);
  });

  return { panels, items };
}
