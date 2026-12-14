/**
 * Automated Unit Tests for Interactive Workspace Cutouts (`src/cutouts.js`)
 * Covers all 4 shapes, rotation, N×M ventilation grid array, multi-topology
 * panel target resolution, panel-anchoring across L/W/H changes, <5mm clearance warnings,
 * smart snapping, and CRUD lifecycle.
 */

import assert from 'node:assert/strict';
import {
  SAFE_MARGIN_MM,
  SNAP_THRESHOLD_MM,
  __resetMemoryCutoutsForTest,
  getBoxCutouts,
  addBoxCutout,
  updateBoxCutout,
  duplicateBoxCutout,
  deleteBoxCutout,
  clearBoxCutouts,
  resolvePanelTargets,
  findPanelAtPoint,
  computeSnapOffset,
  evaluateCutout,
  evaluateWorkspaceCutouts
} from '../src/cutouts.js';
import { initRegistry, getBox } from '../src/registry.js';

initRegistry();
const rteDesc = getBox('rtebox');
const mailerDesc = getBox('mailerbox');
const glue6Desc = getBox('boxtype1');
const gableAutoLockDesc = getBox('gableautolock');
const hotdogTrayDesc = getBox('hotdogtray');

__resetMemoryCutoutsForTest();

// 1. Test resolvePanelTargets across topologies
{
  const rteVals = { L: 120, W: 50, H: 130, bleed: 3 };
  const rtePanels = resolvePanelTargets(rteDesc, rteVals, rteDesc.geometry(rteVals));
  assert(rtePanels.some(p => p.id === 'front' && Math.abs(p.w - 120) < 0.2), 'RTE should expose FRONT panel');
  assert(rtePanels.some(p => p.id === 'top_lid'), 'RTE should expose TOP LID panel');
  assert(rtePanels.some(p => p.id === 'free' && p.isFree), 'RTE should include FREE fallback');

  const mbVals = { L: 150, W: 220, H: 40, bleed: 3 };
  const mbPanels = resolvePanelTargets(mailerDesc, mbVals, mailerDesc.geometry(mbVals));
  const lid = mbPanels.find(p => p.id === 'lid');
  assert(lid && Math.abs(lid.w - 148) < 0.5 && Math.abs(lid.h - 220.42) < 0.5, 'Mailer should expose TOP LID panel');
  assert(mbPanels.some(p => p.id === 'base'), 'Mailer should expose BASE panel');

  const g6Vals = { L: 300, W: 210, H: 70, bleed: 3 };
  const g6Panels = resolvePanelTargets(glue6Desc, g6Vals, glue6Desc.geometry(g6Vals));
  assert(g6Panels.some(p => p.id === 'top_lid'), 'Hinged Lid Glue 6 should expose TOP LID panel');
  assert(g6Panels.some(p => p.id === 'base'), 'Hinged Lid Glue 6 should expose BASE panel');
  assert(g6Panels.some(p => p.id === 'hinge'), 'Hinged Lid Glue 6 should expose HINGE panel');

  const gblVals = { L: 180, W: 120, H: 80, board: 0.42, bleed: 3 };
  const gblPanels = resolvePanelTargets(gableAutoLockDesc, gblVals, gableAutoLockDesc.geometry(gblVals));
  assert(gblPanels.some(p => p.id === 'free' && p.isFree), 'Gable Auto-Lock should include FREE fallback');
  assert(gblPanels.length >= 2, 'Gable Auto-Lock should expose panel targets');

  const hdtVals = { L: 120, W: 50, H: 35, bleed: 3 };
  const hdtPanels = resolvePanelTargets(hotdogTrayDesc, hdtVals, hotdogTrayDesc.geometry(hdtVals));
  assert(hdtPanels.some(p => p.id === 'base'), 'Hot Dog Tray should expose BASE panel');
}

// 2. Test all 4 shapes, rotation 90°, and grid array (cols × rows)
{
  const panel = { id: 'front', name: 'FRONT', xL: -60, xR: 60, yT: -80, yB: 80, cx: 0, cy: 0, w: 120, h: 160, isFree: false };

  const cCircle = evaluateCutout({ shape: 'circle', panelId: 'front', diameter: 16 }, panel);
  assert.equal(cCircle.paths.length, 1);
  assert.equal(cCircle.paths[0][0][0], 'M');
  assert.equal(cCircle.paths[0][cCircle.paths[0].length - 1][0], 'Z');
  assert.equal(cCircle.bbox.w, 16);
  assert.equal(cCircle.bbox.h, 16);
  assert.equal(cCircle.status, 'ok');

  const cStadiumRot = evaluateCutout({ shape: 'stadium', panelId: 'front', w: 40, h: 14, rotation: 90 }, panel);
  assert.equal(cStadiumRot.bbox.w, 14);
  assert.equal(cStadiumRot.bbox.h, 40);

  const cRect = evaluateCutout({ shape: 'rect', panelId: 'front', w: 50, h: 30 }, panel);
  assert.equal(cRect.bbox.w, 50);
  assert.equal(cRect.bbox.h, 30);

  const cRoundGrid = evaluateCutout({
    shape: 'rounded_rect',
    panelId: 'front',
    w: 20,
    h: 10,
    r: 3,
    cols: 3,
    rows: 2,
    gapX: 5,
    gapY: 6
  }, panel);
  // 3 * 20 + 2 * 5 = 70 width; 2 * 10 + 1 * 6 = 26 height
  assert.equal(cRoundGrid.paths.length, 6);
  assert.equal(cRoundGrid.polygonsLocal.length, 6);
  assert.equal(cRoundGrid.bbox.w, 70);
  assert.equal(cRoundGrid.bbox.h, 26);
  assert.equal(cRoundGrid.status, 'ok');
}

// 3. Test clearance thresholds (< 5mm warn, < 0mm overflow) and smart snap
{
  const panel = { id: 'front', name: 'FRONT', xL: -50, xR: 50, yT: -50, yB: 50, cx: 0, cy: 0, w: 100, h: 100, isFree: false };

  // w=90 centered -> clearance = (100 - 90)/2 = 5.0 mm -> ok
  assert.equal(evaluateCutout({ shape: 'rect', panelId: 'front', w: 90, h: 40 }, panel).status, 'ok');
  // w=92 centered -> clearance = 4.0 mm (< 5mm) -> warn
  const warnRes = evaluateCutout({ shape: 'rect', panelId: 'front', w: 92, h: 40 }, panel);
  assert.equal(warnRes.status, 'warn');
  assert.equal(warnRes.minClearance, 4);
  // w=104 centered -> clearance = -2.0 mm -> overflow
  const overRes = evaluateCutout({ shape: 'rect', panelId: 'front', w: 104, h: 40 }, panel);
  assert.equal(overRes.status, 'overflow');
  assert.equal(overRes.minClearance, -2);

  // Smart snap within 3 mm
  const snapped = computeSnapOffset(panel, 2.2, -1.8, SNAP_THRESHOLD_MM, false);
  assert.deepEqual(snapped, { offsetX: 0, offsetY: 0, snapX: true, snapY: true });
  const unsnappedShift = computeSnapOffset(panel, 2.2, -1.8, SNAP_THRESHOLD_MM, true);
  assert.deepEqual(unsnappedShift, { offsetX: 2.2, offsetY: -1.8, snapX: false, snapY: false });
}

// 4. Test Panel-Anchoring across L/W/H resize + CRUD persistence
{
  const vals1 = { L: 150, W: 220, H: 40, bleed: 3 };
  const panels1 = resolvePanelTargets(mailerDesc, vals1, mailerDesc.geometry(vals1));
  const added = addBoxCutout('mailerbox', 'rounded_rect', panels1);
  assert.equal(added.panelId, 'lid');

  const eval1 = evaluateWorkspaceCutouts(mailerDesc, vals1, mailerDesc.geometry(vals1));
  assert.equal(eval1.items.length, 1);
  assert.equal(eval1.items[0].bbox.cx, eval1.items[0].panel.cx);
  assert.equal(eval1.items[0].bbox.cy, eval1.items[0].panel.cy);

  // Resize Mailer L from 150 -> 260 and W from 220 -> 300
  const vals2 = { L: 260, W: 300, H: 40, bleed: 3 };
  const eval2 = evaluateWorkspaceCutouts(mailerDesc, vals2, mailerDesc.geometry(vals2));
  assert.equal(eval2.items[0].bbox.cx, eval2.items[0].panel.cx);
  assert.equal(eval2.items[0].bbox.cy, eval2.items[0].panel.cy);

  // CRUD ops
  updateBoxCutout('mailerbox', added.id, { cols: 3, rows: 1, diameter: 12, shape: 'circle' });
  const dup = duplicateBoxCutout('mailerbox', added.id);
  assert(dup && dup.id !== added.id);
  assert.equal(getBoxCutouts('mailerbox').length, 2);

  // Hit detection across panels
  const foundLid = findPanelAtPoint(eval2.panels, eval2.items[0].bbox.cx, eval2.items[0].bbox.cy);
  assert.equal(foundLid.id, 'lid');
  const foundFree = findPanelAtPoint(eval2.panels, 9999, 9999);
  assert.equal(foundFree.id, 'free');

  assert.equal(deleteBoxCutout('mailerbox', dup.id), true);
  assert.equal(getBoxCutouts('mailerbox').length, 1);
  clearBoxCutouts('mailerbox');
  assert.equal(getBoxCutouts('mailerbox').length, 0);
}

console.log(`All workspace cutout engine & persistence tests passed (SAFE_MARGIN_MM=${SAFE_MARGIN_MM})!`);
